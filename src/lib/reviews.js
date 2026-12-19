export const MIN_REVIEW_WORDS = 10;
export const MIN_UNIQUE_WORDS = 6;

export function analyzeReviewText(rawComment) {
  const clean = String(rawComment || '')
    .replace(/\s+/g, ' ')
    .trim();

  const tokens = clean
    .toLowerCase()
    .split(/[^a-záéíóúüñ0-9]+/i)
    .filter((w) => w.length >= 2 && /[a-záéíóúüñ]/i.test(w));

  const uniqueTokens = new Set(tokens);
  const validWordCount = tokens.length;
  const uniqueWordCount = uniqueTokens.size;

  if (!clean) {
    return {
      clean,
      validWordCount: 0,
      uniqueWordCount: 0,
      isValid: false,
      reason: `Escribe al menos ${MIN_REVIEW_WORDS} palabras reales sobre tu experiencia.`,
    };
  }

  if (/(https?:\/\/|www\.)/i.test(clean)) {
    return {
      clean,
      validWordCount,
      uniqueWordCount,
      isValid: false,
      reason: 'Las reseñas verificadas no pueden contener enlaces.',
    };
  }

  if (/(.)\1{5,}/i.test(clean)) {
    return {
      clean,
      validWordCount,
      uniqueWordCount,
      isValid: false,
      reason: 'Evita repetir la misma letra muchas veces seguidas.',
    };
  }

  if (validWordCount < MIN_REVIEW_WORDS) {
    const missing = MIN_REVIEW_WORDS - validWordCount;
    return {
      clean,
      validWordCount,
      uniqueWordCount,
      isValid: false,
      reason: `Faltan ${missing} palabra(s) real(es) para verificar la reseña.`,
    };
  }

  if (uniqueWordCount < MIN_UNIQUE_WORDS) {
    return {
      clean,
      validWordCount,
      uniqueWordCount,
      isValid: false,
      reason: `Usa al menos ${MIN_UNIQUE_WORDS} palabras distintas (sin repetir siempre las mismas).`,
    };
  }

  return {
    clean,
    validWordCount,
    uniqueWordCount,
    isValid: true,
    reason: 'Reseña verificada lista para publicar.',
  };
}

export function validateVerifiedReview({ rating, comment }) {
  const numRating = Number(rating);
  if (!Number.isFinite(numRating) || numRating < 1 || numRating > 5) {
    return {
      ok: false,
      error: 'Elige una puntuación de 1 a 5 estrellas.',
    };
  }

  const analysis = analyzeReviewText(comment);
  if (!analysis.isValid) {
    return {
      ok: false,
      error: analysis.reason,
    };
  }

  return {
    ok: true,
    rating: Math.round(numRating * 2) / 2,
    comment: analysis.clean,
  };
}