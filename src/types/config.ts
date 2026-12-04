export interface WhatsAppConfig {
  accessToken: string;
  appSecret: string;
  phoneNumberId: string;
  verifyToken: string;
  graphApiVersion?: string;
}

export interface AppConfig {
  groq: {
    apiKey: string;
    model: string;
  };
  rag: {
    documentPath: string;
    dataDirectory: string;
    embeddingModel: string;
  };
  whatsapp?: {
    port: number;
    config: WhatsAppConfig;
  };
}
