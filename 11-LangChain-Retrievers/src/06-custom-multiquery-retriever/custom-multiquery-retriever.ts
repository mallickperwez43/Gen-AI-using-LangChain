import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { Document, type DocumentInterface } from "@langchain/core/documents";
import { BaseRetriever } from "@langchain/core/retrievers";
import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";

// API Key

const GOOGLE_KEY = process.env.GOOGLE_API_KEY;

if (!GOOGLE_KEY) {
    throw new Error("No GOOGLE API Key found");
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

// Normal Retriever

const retriever = vectorstore.asRetriever({
    k: 5,
});

// Custom MultiQuery Retriever

class CustomMultiQueryRetriever extends BaseRetriever {
    lc_namespace: string[] = [
        "custom",
        "retrievers",
        "multiquery",
    ];

    retriever: BaseRetriever;

    llm: ChatGoogle;

    constructor(retriever: BaseRetriever, llm: ChatGoogle) {
        super({});
        this.retriever = retriever;
        this.llm = llm;
    }

    async _getRelevantDocuments(_query: string): Promise<Document[]> {
        // S1 : Generate multiple queries
        const prompt = `
            Generate 3 different search queries for the following user question.
            
            Each query should appraoch the question from a different perspective.
            
            Return ONLY the queries, one per line.

            User question : 
            ${_query}
        `;

        const response = await this.llm.invoke(prompt);

        const generatedText = response.content.toString();

        // S2 : Convert text into query array

        const queries = generatedText
            .split("\n")
            .map((q) =>
                q
                    .replace(/^\d+[\.\)]\s*/, "")
                    .replace(/^[-*]\s*/, "")
                    .trim()
            )
            .filter(Boolean);

        console.log("\n---------------- GENERATED QUERIES ----------------");

        for (let i = 0; i < queries.length; i++) {
            console.log(`${i + 1}. ${queries[i]}`);
        }

        // S3 : Retrieve documents for each query

        const allResults: Document[] = [];

        for (const generatedQuery of queries) {
            const results = await this.retriever.invoke(generatedQuery);
            allResults.push(...results);
        }

        // S4 : Remove duplicates documents

        const uniqueDocuments = new Map<string, Document>();
        for (const doc of allResults) {
            const key = doc.pageContent;
            if (!uniqueDocuments.has(key)) {
                uniqueDocuments.set(key, doc);
            }
        }

        // S5 : Return unique documents

        return Array.from(uniqueDocuments.values());
    }
}

// Create Custom Retriever

const multiQueryRetriever = new CustomMultiQueryRetriever(
    retriever,
    model,
);

// Query

const query = "How to improve energy levels and maintain balance?";

// Retrieve

const results = await multiQueryRetriever.invoke(query);

// Print Results

console.log("\n---------------- MULTIQUERY RESULTS ----------------");

for (let i = 0; i < results.length; i++) {
    console.log(`\n--- Result ${i + 1} ---`);
    console.log(results[i]?.pageContent);
    console.log("Source:", results[i]?.metadata.source);
}
