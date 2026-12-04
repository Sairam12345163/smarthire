let extractorPromise = null;

/**
 * Lazy-load and cache the HuggingFace feature-extraction pipeline (ESM package).
 */
async function getExtractor() {
    if (!extractorPromise) {
        extractorPromise = (async () => {
            const { pipeline } = await import('@xenova/transformers');
            return pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
        })().catch((err) => {
            extractorPromise = null;
            throw err;
        });
    }
    return extractorPromise;
}

/**
 * Split text into chunks of ~200 words, embed each chunk with mean pooling and
 * L2 normalization, then average the chunk vectors into a single embedding array.
 */
async function embedText(text) {
    if (!text || typeof text !== 'string' || !text.trim()) {
        return [];
    }

    const extractor = await getExtractor();
    const words = text.trim().split(/\s+/);
    const chunkSize = 200;
    const chunks = [];

    for (let i = 0; i < words.length; i += chunkSize) {
        chunks.push(words.slice(i, i + chunkSize).join(' '));
    }

    const chunkVectors = [];
    for (const chunk of chunks) {
        const output = await extractor(chunk, { pooling: 'mean', normalize: true });
        chunkVectors.push(Array.from(output.data));
    }

    if (chunkVectors.length === 0) {
        return [];
    }

    const dim = chunkVectors[0].length;
    const avgVector = new Array(dim).fill(0);

    for (const vec of chunkVectors) {
        for (let i = 0; i < dim; i++) {
            avgVector[i] += vec[i];
        }
    }

    for (let i = 0; i < dim; i++) {
        avgVector[i] /= chunkVectors.length;
    }

    return avgVector;
}

/**
 * Compute cosine similarity between two numeric vectors, clamped to [0, 1].
 */
function cosineSimilarity(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) {
        return 0;
    }

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }

    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    if (denom === 0) {
        return 0;
    }

    const similarity = dot / denom;
    return Math.max(0, Math.min(1, similarity));
}

/**
 * Compute semantic match percentage (0-100) between resume text and job text.
 */
async function semanticScore(resumeText, jobText) {
    const [resumeVec, jobVec] = await Promise.all([
        embedText(resumeText),
        embedText(jobText)
    ]);

    const similarity = cosineSimilarity(resumeVec, jobVec);
    return Math.round(similarity * 100);
}

module.exports = {
    embedText,
    cosineSimilarity,
    semanticScore
};
