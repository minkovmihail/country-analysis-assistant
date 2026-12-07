export function createSseWriter(reply, runId) {
    let seq = 0;
    let terminal = false;
    const controller = new AbortController();
    const response = reply.raw;
    // A closed connection means the client is no longer consuming the stream.
    response.once('close', () => {
        if (!response.writableEnded) {
            controller.abort();
        }
    });
    function waitForDrain() {
        return new Promise((resolve) => {
            const cleanup = () => {
                response.off('drain', onDrain);
                response.off('close', onClose);
                response.off('error', onError);
                controller.signal.removeEventListener('abort', onAbort);
            };
            const finish = (result) => {
                cleanup();
                resolve(result);
            };
            const onDrain = () => finish(true);
            const onClose = () => finish(false);
            const onError = () => finish(false);
            const onAbort = () => finish(false);
            response.once('drain', onDrain);
            response.once('close', onClose);
            response.once('error', onError);
            controller.signal.addEventListener('abort', onAbort, { once: true });
            if (controller.signal.aborted || response.destroyed) {
                finish(false);
            }
        });
    }
    async function send(type, payload) {
        if (terminal ||
            controller.signal.aborted ||
            response.destroyed ||
            response.writableEnded) {
            return false;
        }
        const event = {
            runId,
            seq: ++seq,
            type,
            payload,
        };
        if (type === 'run.completed' || type === 'run.failed') {
            terminal = true;
        }
        const canContinue = response.write(`data: ${JSON.stringify(event)}\n\n`);
        if (!canContinue) {
            return waitForDrain();
        }
        return true;
    }
    return {
        send,
        signal: controller.signal,
    };
}
//# sourceMappingURL=sse-writer.js.map