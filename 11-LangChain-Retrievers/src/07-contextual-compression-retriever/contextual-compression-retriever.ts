import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { Document, type DocumentInterface } from "@langchain/core/documents";
import { BaseRetriever } from "@langchain/core/retrievers";
import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";

// API key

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

// Documents

const documents: Document[] = [
    new Document({
        pageContent: `
        The Grand Canyon is one of the most visited natural wonders in the world.
        Photosynthesis is the process by which green plants convert sunlight into energy.
        Millions of tourists travel to see it every year. The rocks date back millions of years.
        `,
        metadata: {
            source: "Doc1"
        },
    }),

    new Document({
        pageContent: `
        In medieval Europe, castles were built primarily for defense.
        The chlorophyll in plant cells captures sunlight during photosynthesis.
        Knights wore armor made of metal. Siege weapons were often used to breach castle walls.
        `,
        metadata: {
            source: "Doc2"
        },
    }),

    new Document({
        pageContent: `
        Basketball was invented by Dr. James Naismith in the late 19th century.
        It was originally played with a soccer ball and peach baskets. NBA is now a global league.
        `,
        metadata: {
            source: "Doc3"
        },
    }),

    new Document({
        pageContent: `
        The history of cinema began in the late 1800s. Silent films were the earliest form.
        Thomas Edison was among the pioneers. Photosynthesis does not occur in animal cells.
        Modern filmmaking involves complex CGI and sound design.
        `,
        metadata: {
            source: "Doc4"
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
    documents,
    embeddingModel,
);

// Base Retriever

const baseRetriever = vectorstore.asRetriever({
    k: 4,
});

// Custom Contextual Compression Retriever

class CustomContextualCompressionRetriever extends BaseRetriever {
    lc_namespace: string[] = [
        "custom",
        "retrievers",
        "contextual-compression",
    ];

    baseRetriever: BaseRetriever;
    llm: ChatGoogle;

    constructor(baseRetriever: BaseRetriever, llm: ChatGoogle) {
        super({});
        this.baseRetriever = baseRetriever;
        this.llm = llm;
    }

    async _getRelevantDocuments(_query: string,): Promise<Document[]> {
        // S1 : Retrieve relevant documents
        const documents: Document[] = await this.baseRetriever.invoke(_query);

        // S2 : Compress each document
        const compressedDocuments: Document[] = [];
        for (const doc of documents) {
            const prompt = `
                You are a document compressor.

                Given the user's question and a document, extract ONLY the information from the document that is relevant to answering the question.

                If the document contains no relevent information, return exactly : NO_RELEVENT_INFORMATION

                Do not add information that is not present in the document.

                User question : ${_query}

                Document : ${doc.pageContent}
            `;

            const response = await this.llm.invoke(prompt);

            const compressedText = response.content.toString().trim();

            // Ignore irrelevent documents
            if (compressedText === "NO_RELEVENT_INFORMATION") {
                continue;
            }

            // Create compressed Document

            compressedDocuments.push(
                new Document({
                    pageContent: compressedText,
                    metadata: doc.metadata,
                }),
            );
        }

        return compressedDocuments;
    }
}

// Create Compressed Retriever
const compressedRetriever = new CustomContextualCompressionRetriever(
    baseRetriever,
    model,
);

// Query

const query: string = "What is photosynthesis?";

// Retrieve compressed documents

const compressedResults = await compressedRetriever.invoke(query);

// Print Results

console.log("\n---------------- COMPRESSED RESULTS ----------------");

for (let i = 0; i < compressedResults.length; i++) {
    console.log(`\n--- Result ${i + 1} ---`);
    console.log(compressedResults[i]?.pageContent,);
    console.log("Source:", compressedResults[i]?.metadata.source,);
}