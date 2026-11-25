import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { Document } from "@langchain/core/documents";
import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";
import { MultiQueryRetriever } from "@langchain/classic/retrievers/multi_query";

// API Key

const GOOGLE_KEY = process.env.GOOGLE_API_KEY;

if (!GOOGLE_KEY) {
    throw new Error("No GOOGLE API key found");
}

// LLM

const model = new ChatGoogle({
    model: "gemini-3.1-flash-lite",
    temperature: 0.1,
    apiKey: GOOGLE_KEY,
});

// Health and Wellness Documents

const allDocs = [
    new Document({
        pageContent: "Regular walking boosts heart health and can reduce symptoms of depression.",
        metadata: {
            source: "H1"
        },
    }),

    new Document({
        pageContent: "Consuming leafy greens and fruits helps detox the body and improve longevity.",
        metadata: {
            source: "H2"
        },
    }),

    new Document({
        pageContent: "Deep sleep is crucial for cellular repair and emotional regulation.",
        metadata: {
            source: "H3"
        },
    }),

    new Document({
        pageContent: "Mindfulness and controlled breathing lower cortisol and improve mental clarity.",
        metadata: {
            source: "H4"
        },
    }),

    new Document({
        pageContent: "Drinking sufficient water throughout the day helps maintain metabolism and energy.",
        metadata: {
            source: "H5"
        },
    }),

    new Document({
        pageContent: "The solar energy system in modern homes helps balance electricity demand.",
        metadata: {
            source: "I1"
        },
    }),

    new Document({
        pageContent: "Python balances readability with power, making it a popular system design language.",
        metadata: {
            source: "I2"
        },
    }),

    new Document({
        pageContent: "Photosynthesis enables plants to produce energy by converting sunlight.",
        metadata: {
            source: "I3"
        },
    }),

    new Document({
        pageContent: "The 2022 FIFA World Cup was held in Qatar and drew global energy and excitement.",
        metadata: {
            source: "I4"
        },
    }),

    new Document({
        pageContent: "Black holes bend spacetime and store immense gravitational energy.",
        metadata: {
            source: "I5"
        },
    }),
];

// Embedding Model

const embeddingModel = new GoogleGenerativeAIEmbeddings({
    model: "gemini-embedding-001",
    apiKey: GOOGLE_KEY,
});

// Memory Vector Store

const vectorstore = await MemoryVectorStore.fromDocuments(
    allDocs,
    embeddingModel,
);

// Normal Similarity Retriever

const similarityRetriever = vectorstore.asRetriever({
    searchType: "similarity",
    k: 5,
});

// MultiQuery Retriever

const multiQueryRetriever = MultiQueryRetriever.fromLLM({
    retriever: vectorstore.asRetriever({
        k: 5,
    }),
    llm: model,
});

// Query

const query = "How to improve energy levels and maintain balance?";

// Normal Similarity Search

const similarityResults = await similarityRetriever.invoke(query);

// MultiQuery Search

const multiQueryResults = await multiQueryRetriever.invoke(query);

// Similarity Results

console.log("\n---------------- SIMILARITY RESULTS ----------------");
for (let i = 0; i < similarityResults.length; i++) {
    console.log(`\n--- Result ${i + 1} ---`);
    console.log(similarityResults[i]?.pageContent);
    console.log("Source:", similarityResults[i]?.metadata.source,);
}

// MultiQuery Results

console.log("\n---------------- MULTIQUERY RESULTS ----------------");
for (let i = 0; i < multiQueryResults.length; i++) {
    console.log(`\n--- Result ${i + 1} ---`);
    console.log(multiQueryResults[i]?.pageContent);
    console.log("Source:", multiQueryResults[i]?.metadata.source,);
}