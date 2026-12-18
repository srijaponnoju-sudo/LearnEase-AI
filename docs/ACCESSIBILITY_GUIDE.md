# Accessibility Guide (WCAG 2.2 AA)

## Implemented Accessibility Controls
- **Visual**: Light mode, Dark mode, High-Contrast mode (`>= AA` contrast), Font scaling (`100%`–`150%`), Adjustable line spacing (`1.4`–`2.2`), Visible `:focus-visible` outlines (`3px`).
- **Reading**: Simplified reading mode (max width `65ch`, extra line height), clean Telugu (`Noto Sans Telugu`) and Hindi (`Noto Sans Devanagari`) script rendering alongside `Inter`.
- **Motor & Keyboard**: Full keyboard navigation across all buttons, selects, tabs, Kanban moves, and game ordering controls (`Move Up` / `Move Down` — zero drag-only requirements). Skip-to-content link at page top.
- **Hearing & Speech**: Browser Web Speech API TTS (`speechSynthesis`) & STT (`SpeechRecognition`) with honest runtime capability detection and typing fallback when unsupported.
- **Cognitive**: Calm non-cluttered layout, consistent navigation, clear empty/error states, reduced-motion class + OS `prefers-reduced-motion` media query.
