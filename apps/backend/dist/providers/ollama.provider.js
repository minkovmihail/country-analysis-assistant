export class OllamaProvider {
    baseUrl;
    model;
    constructor(baseUrl, model) {
        this.baseUrl = baseUrl;
        this.model = model;
    }
    async *streamChat(messages, signal) {
        const response = await fetch(`${this.baseUrl}/api/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: this.model,
                messages,
                stream: true,
            }),
            signal,
        });
        if (!response.ok) {
            throw new Error(`Ollama request failed: HTTP ${response.status}`);
        }
        if (!response.body) {
            throw new Error('Ollama returned an empty response stream.');
        }
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let receivedDone = false;
        let generationStats = null;
        const processLine = (line) => {
            const chunk = JSON.parse(line);
            if (chunk.error) {
                throw new Error(chunk.error);
            }
            if (chunk.done) {
                receivedDone = true;
                if (typeof chunk.eval_count !== 'number' ||
                    !Number.isInteger(chunk.eval_count) ||
                    chunk.eval_count < 0 ||
                    typeof chunk.eval_duration !== 'number' ||
                    !Number.isFinite(chunk.eval_duration) ||
                    chunk.eval_duration <= 0) {
                    throw new Error('Ollama returned invalid generation statistics.');
                }
                generationStats = {
                    completionTokens: chunk.eval_count,
                    generationDurationMs: chunk.eval_duration / 1_000_000,
                };
            }
            return chunk.message?.content;
        };
        try {
            while (true) {
                const { value, done } = await reader.read();
                if (done)
                    break;
                buffer += decoder.decode(value, { stream: true });
                let newlineIndex = buffer.indexOf('\n');
                while (newlineIndex !== -1) {
                    const line = buffer.slice(0, newlineIndex).trim();
                    buffer = buffer.slice(newlineIndex + 1);
                    if (line) {
                        const content = processLine(line);
                        if (content) {
                            yield content;
                        }
                    }
                    newlineIndex = buffer.indexOf('\n');
                }
            }
            buffer += decoder.decode();
            if (buffer.trim()) {
                const content = processLine(buffer.trim());
                if (content) {
                    yield content;
                }
            }
            if (!receivedDone || !generationStats) {
                throw new Error('Ollama stream ended before completion.');
            }
            return generationStats;
        }
        finally {
            reader.releaseLock();
        }
    }
}
//# sourceMappingURL=ollama.provider.js.map