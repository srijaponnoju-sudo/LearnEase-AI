"""Hybrid cross-lingual RAG pipeline: abstract VectorStore, FAISS dense search, BM25, RRF reranking, and abstention."""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence, Tuple

import faiss
import numpy as np
from rank_bm25 import BM25Okapi
from sklearn.feature_extraction.text import HashingVectorizer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import Document, DocumentChunk
from app.services.cross_lingual import expand_cross_lingual_query, tokenize_multilingual


@dataclass
class IndexedChunk:
    chunk_id: int
    document_id: int
    document_title: str
    page_number: int
    chapter: str
    section: str
    content: str
    language: str
    extraction_confidence: float


@dataclass
class RetrievalHit:
    chunk: IndexedChunk
    dense_score: float
    bm25_score: float
    rrf_score: float


class VectorStore(ABC):
    """Abstract vector index interface so FAISS can be swapped for pgvector/Qdrant cleanly."""

    @abstractmethod
    def build(self, vectors: np.ndarray) -> None: ...

    @abstractmethod
    def search(self, query_vec: np.ndarray, top_k: int) -> List[Tuple[int, float]]: ...


class FaissVectorStore(VectorStore):
    """FAISS inner-product vector store for normalized dense embeddings."""

    def __init__(self, dimension: int) -> None:
        self.dimension = dimension
        self.index = faiss.IndexFlatIP(dimension)

    def build(self, vectors: np.ndarray) -> None:
        self.index.reset()
        if len(vectors) == 0:
            return
        arr = np.asarray(vectors, dtype=np.float32)
        faiss.normalize_L2(arr)
        self.index.add(arr)

    def search(self, query_vec: np.ndarray, top_k: int) -> List[Tuple[int, float]]:
        if self.index.ntotal == 0:
            return []
        q = np.asarray(query_vec, dtype=np.float32).reshape(1, -1)
        faiss.normalize_L2(q)
        k = min(top_k, self.index.ntotal)
        scores, indices = self.index.search(q, k)
        return [
            (int(idx), float(score))
            for idx, score in zip(indices[0], scores[0])
            if idx >= 0
        ]


class CrossLingualEmbedder:
    """Stateless character+word multilingual dense embedder backed by scikit-learn HashingVectorizer."""

    def __init__(self, dimension: int = 512) -> None:
        self.dimension = dimension
        self._char_vec = HashingVectorizer(
            analyzer="char_wb",
            ngram_range=(3, 5),
            n_features=dimension,
            alternate_sign=False,
            norm="l2",
        )
        self._word_vec = HashingVectorizer(
            tokenizer=tokenize_multilingual,
            token_pattern=None,
            n_features=dimension,
            alternate_sign=False,
            norm="l2",
        )

    def encode(self, texts: Sequence[str]) -> np.ndarray:
        if not texts:
            return np.zeros((0, self.dimension), dtype=np.float32)
        expanded = [expand_cross_lingual_query(t)[0] for t in texts]
        char_mat = self._char_vec.transform(expanded).toarray()
        word_mat = self._word_vec.transform(expanded).toarray()
        combined = (0.35 * char_mat + 0.65 * word_mat).astype(np.float32)
        norms = np.linalg.norm(combined, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        return combined / norms


_embedder = CrossLingualEmbedder(dimension=512)


def retrieve_relevant_chunks(
    db: Session,
    *,
    owner_id: int,
    query: str,
    document_id: Optional[int] = None,
    subject: Optional[str] = None,
    chapter: Optional[str] = None,
    top_k: int = 5,
) -> Tuple[List[RetrievalHit], bool]:
    """
    Execute hybrid cross-lingual retrieval (FAISS dense + BM25 + RRF reranking).
    Respects user ownership, document_id, subject isolation, and chapter filtering.
    Returns (hits, sufficient_evidence).
    """
    stmt = (
        select(DocumentChunk, Document.title)
        .join(Document, DocumentChunk.document_id == Document.id)
        .where(Document.owner_id == owner_id, Document.is_deleted.is_(False))
    )
    if document_id is not None:
        stmt = stmt.where(Document.id == document_id)
    if subject and document_id is None:
        stmt = stmt.where(
            (DocumentChunk.subject.ilike(f"%{subject}%")) | (Document.subject.ilike(f"%{subject}%"))
        )
    if chapter:
        stmt = stmt.where(DocumentChunk.chapter.ilike(f"%{chapter}%"))

    rows = db.execute(stmt).all()
    if not rows:
        return [], False

    items: List[IndexedChunk] = [
        IndexedChunk(
            chunk_id=chunk.id,
            document_id=chunk.document_id,
            document_title=doc_title,
            page_number=chunk.page_number,
            chapter=chunk.chapter,
            section=chunk.section,
            content=chunk.content,
            language=chunk.language,
            extraction_confidence=chunk.extraction_confidence,
        )
        for chunk, doc_title in rows
    ]

    # 1. Dense search via FAISS
    corpus_texts = [f"{it.chapter} {it.section} {it.content}" for it in items]
    corpus_vecs = _embedder.encode(corpus_texts)
    query_vec = _embedder.encode([query])[0]
    store = FaissVectorStore(dimension=_embedder.dimension)
    store.build(corpus_vecs)
    dense_hits = store.search(query_vec, top_k=min(len(items), max(top_k * 2, 10)))
    dense_map: Dict[int, float] = {idx: score for idx, score in dense_hits}
    dense_rank: Dict[int, int] = {idx: rank for rank, (idx, _) in enumerate(dense_hits, start=1)}

    # 2. BM25 lexical search with cross-lingual token expansion
    tokenized_docs = [expand_cross_lingual_query(txt)[1] for txt in corpus_texts]
    _, expanded_query_tokens = expand_cross_lingual_query(query)
    bm25 = BM25Okapi(tokenized_docs)
    bm25_scores = bm25.get_scores(expanded_query_tokens)
    bm25_order = sorted(range(len(items)), key=lambda i: float(bm25_scores[i]), reverse=True)
    bm25_rank: Dict[int, int] = {
        idx: rank for rank, idx in enumerate(bm25_order, start=1) if bm25_scores[idx] > 0
    }

    # 3. Reciprocal Rank Fusion (k=60) + lexical overlap verification
    query_token_set = set(expanded_query_tokens)
    fused: List[RetrievalHit] = []
    for idx, item in enumerate(items):
        d_score = dense_map.get(idx, 0.0)
        b_score = float(bm25_scores[idx])
        rrf = 0.0
        if idx in dense_rank:
            rrf += 1.0 / (60.0 + dense_rank[idx])
        if idx in bm25_rank:
            rrf += 1.0 / (60.0 + bm25_rank[idx])
        doc_tokens = set(tokenized_docs[idx])
        overlap = len(query_token_set & doc_tokens)
        if overlap == 0 and d_score < 0.25:
            continue
        fused.append(
            RetrievalHit(
                chunk=item,
                dense_score=round(d_score, 4),
                bm25_score=round(b_score, 4),
                rrf_score=round(rrf + min(overlap * 0.005, 0.04) + d_score * 0.05, 5),
            )
        )

    fused.sort(key=lambda h: h.rrf_score, reverse=True)
    top_hits = fused[:top_k]

    if not top_hits:
        return [], False

    best = top_hits[0]
    best_tokens = set(expand_cross_lingual_query(best.chunk.content + " " + best.chunk.chapter)[1])
    stop_words = {
        "what", "which", "who", "whom", "where", "when", "why", "how", "is", "are", "was", "were",
        "be", "been", "being", "am", "do", "does", "did", "can", "could", "will", "would", "shall",
        "should", "may", "might", "must", "have", "has", "had", "the", "a", "an", "in", "on", "at",
        "of", "to", "for", "from", "with", "by", "about", "into", "through", "between", "and", "or",
        "not", "this", "that", "these", "those", "there", "here", "please", "tell", "me", "explain",
        "give", "exact", "name", "new", "my", "say", "uploaded", "textbook", "document", "book",
        "notes", "pdf", "file", "page", "chapter", "sample", "demo",
        "ఏమిటి", "ఎలా", "ఎక్కడ", "ఎప్పుడు", "ఎందుకు", "గురించి", "వివరించండి", "చెప్పండి", "ఉన్న", "పేరు",
        "क्या", "कैसे", "कहाँ", "कब", "क्यों", "बताएं", "बारे", "में", "है", "हैं", "और",
    }
    meaningful_query_tokens = {t for t in query_token_set if t not in stop_words and len(t) >= 3}
    meaningful_overlap = len(meaningful_query_tokens & best_tokens)
    overlap_ratio = meaningful_overlap / max(1, len(meaningful_query_tokens))

    # Abstain when neither semantic similarity nor meaningful multi-term concept overlap supports the question
    if len(meaningful_query_tokens) >= 4:
        sufficient = (
            (meaningful_overlap >= 2 and (best.dense_score >= 0.16 or best.bm25_score >= 0.85))
            or (overlap_ratio >= 0.5 and meaningful_overlap >= 1)
            or (best.dense_score >= 0.45)
        )
    else:
        sufficient = (
            (meaningful_overlap >= 1 and (best.dense_score >= 0.22 or best.bm25_score >= 0.85))
            or (overlap_ratio >= 0.5 and meaningful_overlap >= 1 and best.dense_score >= 0.10)
            or (best.dense_score >= 0.45)
        )
    return top_hits, sufficient
