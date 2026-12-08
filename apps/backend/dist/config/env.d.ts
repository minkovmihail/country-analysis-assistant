import 'dotenv/config';
export declare const env: {
    HOST: string;
    PORT: number;
    OLLAMA_BASE_URL: string;
    OLLAMA_MODEL: string;
    AZURE_OPENAI_API_VERSION: string;
    LLM_PROVIDER: "ollama" | "azure-openai";
    AZURE_OPENAI_ENDPOINT?: string | undefined;
    AZURE_OPENAI_API_KEY?: string | undefined;
    AZURE_OPENAI_DEPLOYMENT?: string | undefined;
};
