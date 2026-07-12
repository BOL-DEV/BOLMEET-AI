import WebSocket from "ws";

export interface DeepgramStreamConfig {
  apiKey: string;
  sampleRate?: number;
  onTranscript: (data: any) => void;
  onError?: (err: Error) => void;
  onClose?: () => void;
}

export class DeepgramStream {
  private ws: WebSocket | null = null;
  private config: DeepgramStreamConfig;

  constructor(config: DeepgramStreamConfig) {
    this.config = config;
  }

  connect() {
    const sampleRate = this.config.sampleRate || 16000;
    // Connect to Deepgram live streaming endpoint with recommended settings:
    // Nova-2 model, linear16 encoding, mono channel, punctuated transcripts, and smart formatting
    const url = `wss://api.deepgram.com/v1/listen?model=nova-2&encoding=linear16&sample_rate=${sampleRate}&channels=1&interim_results=false&punctuate=true&smart_format=true`;

    this.ws = new WebSocket(url, {
      headers: {
        Authorization: `Token ${this.config.apiKey}`,
      },
    });

    this.ws.on("open", () => {
      console.log("Connected to Deepgram Streaming API WebSocket");
    });

    this.ws.on("message", (data: WebSocket.Data) => {
      try {
        const response = JSON.parse(data.toString());
        this.config.onTranscript(response);
      } catch (err) {
        console.error("Error parsing Deepgram socket payload: ", err);
      }
    });

    this.ws.on("error", (err: Error) => {
      console.error("Deepgram WebSocket encountered an error: ", err);
      if (this.config.onError) {
        this.config.onError(err);
      }
    });

    this.ws.on("close", () => {
      console.log("Deepgram Streaming API connection closed cleanly");
      if (this.config.onClose) {
        this.config.onClose();
      }
    });
  }

  sendAudio(chunk: Buffer) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(chunk);
    }
  }

  close() {
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          // Send final empty payload or close trigger signature to let Deepgram flush final buffers
          this.ws.send(JSON.stringify({ type: "CloseStream" }));
          this.ws.close();
        } else if (this.ws.readyState === WebSocket.CONNECTING) {
          this.ws.terminate();
        }
      } catch (err) {
        console.error("Error closing Deepgram socket:", err);
      }
      this.ws = null;
    }
  }
}
