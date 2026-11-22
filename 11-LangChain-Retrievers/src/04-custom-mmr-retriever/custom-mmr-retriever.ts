import "dotenv/config";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { Document, type DocumentInterface } from "@langchain/core/documents";
import { BaseRetriever } from "@langchain/core/retrievers";
import type { CallbackManagerForRetrieverRun } from "@langchain/core/callbacks/manager";
import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";

// API Key

const GOOGLE_KEY = process.env.GOOGLE_API_KEY;

if (!GOOGLE_KEY) {
    throw new Error("No GOOGLE API key found");
}

// Documents

const documents = [
    new Document({
        pageContent: "LangChain makes it easy to work with LLMs.",
    }),

    new Document({
        pageContent: "LangChain is used to build LLM based applications.",
    }),

    new Document({
        pageContent: "Chroma is used to store and search document embeddings.",
    }),

    new Document({
        pageContent: "Embeddings are vector representations of text.",
    }),

    new Document({
        pageContent: "MMR helps you get diverse results when doing similarity search.",
    }),

    new Document({
        pageContent: "LangChain supports Chroma, FAISS, Pinecone, and more.",
    }),
];

// Embedding Model

const embeddingModel = new GoogleGenerativeAIEmbeddings({
    model: "gemini-embedding-001",
    apiKey: GOOGLE_KEY,
});

// Memory Vector Store

const vectorstore = await MemoryVectorStore.fromDocuments(
    documents,
    embeddingModel,
);

// Cosine Similarity

function cosineSimilarity(A: number[], B: number[]): number {
    let dotProduct = 0;
    let magnitudeA = 0;
    let magnitudeB = 0;

    for (let i = 0; i < A.length; i++) {
        dotProduct += A[i]! * B[i]!;
        magnitudeA += A[i]! * A[i]!;
        magnitudeB += B[i]! * B[i]!;
    }

    return (dotProduct / (Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB)));
}

// Custom MMR Retriever

class CustomMMRRetriever extends BaseRetriever {
    lc_namespace: string[] = ["custom", "retriever"];

    private vectorstore: MemoryVectorStore;
    private embeddingModel: GoogleGenerativeAIEmbeddings;

    private k: number;
    private fetchK: number;
    private lambda: number;

    constructor(
        vectorstore: MemoryVectorStore,
        embeddingModel: GoogleGenerativeAIEmbeddings,
        k: number,
        fetchK: number,
        lambda: number
    ) {
        super();

        this.vectorstore = vectorstore;
        this.embeddingModel = embeddingModel;

        this.k = k;
        this.fetchK = fetchK;
        this.lambda = lambda;
    }

    async _getRelevantDocuments(_query: string,
        _runManager?: CallbackManagerForRetrieverRun): Promise<Document[]> {
        // S1 : Get candidate documents
        const candidates = await this.vectorstore.similaritySearch(
            _query,
            this.fetchK,
        );

        // S2 : Create query embedding
        const queryEmbedding = await this.embeddingModel.embedQuery(_query);

        // S3 : Create documents embeddings
        const documentsEmbeddings = await this.embeddingModel.embedDocuments(
            candidates.map((doc) => doc.pageContent),
        );

        // S4 : Store selected documents indexes
        const selectedIndexes: number[] = [];

        // S5 : Select documents using MMR
        while (selectedIndexes.length < this.k && selectedIndexes.length < candidates.length) {
            let bestIndex = -1;
            let bestMMRScore = -Infinity;

            for (let i = 0; i < candidates.length; i++) {
                // Skip docs where already selected
                if (selectedIndexes.includes(i)) {
                    continue;
                }

                // Similarity between query and document
                const querySimilarity = cosineSimilarity(
                    queryEmbedding,
                    documentsEmbeddings[i]!,
                );

                // Maximum similarity with selected docs
                let maxDocumentSimilarity = 0;
                for (const selectedIndex of selectedIndexes) {
                    const documentSimilarity = cosineSimilarity(
                        documentsEmbeddings[i]!,
                        documentsEmbeddings[selectedIndex]!,
                    )

                    maxDocumentSimilarity = Math.max(
                        maxDocumentSimilarity,
                        documentSimilarity
                    );
                }

                // MMR Formula
                const mmrscore =
                    this.lambda * querySimilarity -
                    (1 - this.lambda) * maxDocumentSimilarity;

                // Find best document

                if (mmrscore > bestMMRScore) {
                    bestMMRScore = mmrscore;
                    bestIndex = i;
                }
            }

            // Add best document
            if (bestIndex !== -1) {
                selectedIndexes.push(bestIndex);
            }
        }

        // S6: Return selected documents
        return selectedIndexes.map(
            (index) => candidates[index]!,
        );
    }
};

// Create Custom Retriever

const retriever = new CustomMMRRetriever(
    vectorstore,
    embeddingModel,
    3,
    6,
    0.5
);

// Query 

const query = "What is LangChain?";

// Run retriever

const results = await retriever.invoke(query);

// Print Results

console.log("\n---------------- CUSTOM MMR RESULTS ----------------");

for (let i = 0; i < results.length; i++) {
    console.log(`\n--- Result ${i + 1} ---`);
    console.log(results[i]?.pageContent);
}
