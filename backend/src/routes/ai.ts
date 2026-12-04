import { Hono } from 'hono';

type Bindings = {
  DB: D1Database;
  AI: any;
};

const app = new Hono<{ Bindings: Bindings }>();

// Helper to decode Base64 data URI to Uint8Array
function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^;]+;base64,/, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * 1. POST /api/ai/ocr — Cloudflare Workers Vision AI for Handwriting & Printed OCR
 */
app.post('/ocr', async (c) => {
  const ai = c.env.AI;
  if (!ai) {
    return c.json({ code: 'AI_NOT_BOUND', message: 'Cloudflare AI binding is not configured.' }, 500);
  }

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ code: 'INVALID_JSON', message: 'Invalid JSON request payload.' }, 400);
  }

  const { image } = body;
  if (!image || typeof image !== 'string') {
    return c.json({ code: 'IMAGE_REQUIRED', message: 'Base64 image is required.' }, 400);
  }

  try {
    const imageBytes = Array.from(base64ToUint8Array(image));

    const prompt = `You are an elite academic, scientific, and technical OCR Vision AI system.
Transcribe all text and structured content from this image with extreme precision, following these strict rules:

1. MATHEMATICAL & SCIENTIFIC FORMULAS:
- Transcribe mathematical, physical, and chemical formulas in clean standard LaTeX math syntax (e.g. $1/f = 1/v + 1/u$, $\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}$, $E = mc^2$, $\\lambda = h/p$).
- Faithfully preserve fractions, subscripts ($v_1, u_0, f_{\\text{avg}}$), superscripts ($x^2, e^{-x}$), and Greek symbols ($\\pm, \\lambda, \\theta, \\pi, \\Delta$).
- Understand academic and physics context: in optics, correctly transcribe "$v = \\text{image distance}$" (NOT "range distance"), "$u = \\text{object distance}$", and "$f = \\text{focal length}$".

2. TABLES & MATRICES:
- Reconstruct any tabular data or matrices into clean, well-aligned Markdown tables using pipe delimiters (| col 1 | col 2 |) and header dashes.
- Preserve all cell values, column alignments, and formulas inside cells.

3. DOCUMENT STRUCTURE & NUMBERING INTEGRITY:
- Pay meticulous attention to numbered sections and lists: NEVER confuse '3.' with '13.', or '8.' with '18.'.
- Accurately transcribe headings, subheadings, bullet points, and page numbers (e.g. "Page 1", NOT "Poge 1").
- Maintain natural multi-column reading order from top-to-bottom and left-to-right.

4. HANDWRITING & CURSIVE ACCURACY:
- Read cursive, slanted, and student handwriting carefully by using surrounding context to deduce ambiguous letters (e.g. "Anik Singh", "distance", "concave mirror").

5. DIAGRAMS & FIGURES:
- Extract all textual labels, variable annotations, arrows, and axis titles from diagrams (e.g. ray diagrams, geometric figures, charts).
- Include a concise markdown bracket describing the diagram layout, e.g.:
  *[Diagram: Ray diagram of a concave mirror illustrating focal point F and center of curvature C]*

OUTPUT INSTRUCTION:
Output ONLY the clean transcribed Markdown text without conversational remarks, intros, or explanations.`;

    const response: any = await ai.run('@cf/meta/llama-3.2-11b-vision-instruct', {
      image: imageBytes,
      prompt,
      max_tokens: 4096,
    });

    const recognizedText = response?.response || response?.description || response?.text || '';

    return c.json({
      success: true,
      text: recognizedText.trim(),
      model: '@cf/meta/llama-3.2-11b-vision-instruct'
    });
  } catch (err: any) {
    console.error('[AI OCR Error]', err);
    return c.json({
      code: 'OCR_FAILED',
      message: err.message || 'Vision AI extraction failed on Cloudflare edge.'
    }, 500);
  }
});

/**
 * 2. POST /api/ai/summarize — Speech-to-Text Cleaner & Summarizer
 */
app.post('/summarize', async (c) => {
  const ai = c.env.AI;
  if (!ai) {
    return c.json({ code: 'AI_NOT_BOUND', message: 'Cloudflare AI binding is not configured.' }, 500);
  }

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ code: 'INVALID_JSON', message: 'Invalid JSON request payload.' }, 400);
  }

  const { text, mode = 'summarize' } = body;
  if (!text || typeof text !== 'string') {
    return c.json({ code: 'TEXT_REQUIRED', message: 'Text is required for summarization.' }, 400);
  }

  try {
    let systemInstruction = 'You are an executive notes assistant. You output only the final formatted text without conversational remarks, introductions, or apologies.';
    let userPrompt = '';

    if (mode === 'summarize') {
      userPrompt = `Please synthesize the following speech dictation into a clear, to-the-point summary. Use bullet points for key items and action points. Strip out conversational filler, repetitions, and hesitation words:\n\n${text}`;
    } else {
      userPrompt = `Please clean and format the following speech dictation into clean, readable text. Fix punctuation, sentence capitalization, and paragraph breaks. Remove speech filler words (um, uh, like, you know) while preserving all original information. Output only the polished text:\n\n${text}`;
    }

    const response: any = await ai.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userPrompt }
      ],
      max_tokens: 2048,
    });

    const outputText = response?.response || response?.text || '';

    return c.json({
      success: true,
      text: outputText.trim(),
      mode,
      model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
    });
  } catch (err: any) {
    console.error('[AI Summarize Error]', err);
    return c.json({
      code: 'SUMMARIZE_FAILED',
      message: err.message || 'AI text processing failed.'
    }, 500);
  }
});

/**
 * 3. POST /api/ai/transcribe — Cloudflare Whisper Audio Transcription
 */
app.post('/transcribe', async (c) => {
  const ai = c.env.AI;
  if (!ai) {
    return c.json({ code: 'AI_NOT_BOUND', message: 'Cloudflare AI binding is not configured.' }, 500);
  }

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ code: 'INVALID_JSON', message: 'Invalid JSON request payload.' }, 400);
  }

  const { audio } = body;
  if (!audio || typeof audio !== 'string') {
    return c.json({ code: 'AUDIO_REQUIRED', message: 'Base64 audio is required.' }, 400);
  }

  try {
    const audioBytes = Array.from(base64ToUint8Array(audio));

    const response: any = await ai.run('@cf/openai/whisper-large-v3-turbo', {
      audio: audioBytes
    });

    return c.json({
      success: true,
      text: (response?.text || '').trim(),
      model: '@cf/openai/whisper-large-v3-turbo'
    });
  } catch (err: any) {
    console.error('[AI Transcribe Error]', err);
    return c.json({
      code: 'TRANSCRIBE_FAILED',
      message: err.message || 'Whisper transcription failed.'
    }, 500);
  }
});

export default app;
