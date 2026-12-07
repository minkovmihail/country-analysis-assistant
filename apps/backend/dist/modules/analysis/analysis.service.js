function delay(ms, signal) {
    if (signal.aborted) {
        return Promise.resolve(false);
    }
    return new Promise((resolve) => {
        const timer = setTimeout(() => {
            cleanup();
            resolve(true);
        }, ms);
        const onAbort = () => {
            clearTimeout(timer);
            cleanup();
            resolve(false);
        };
        const cleanup = () => {
            signal.removeEventListener('abort', onAbort);
        };
        signal.addEventListener('abort', onAbort, { once: true });
        if (signal.aborted) {
            onAbort();
        }
    });
}
export async function runMockAnalysis(send, signal) {
    if (!(await send('step.started', {
        stepId: 'analyze',
        label: 'Analyzing country and regional context',
    })))
        return;
    if (!(await delay(800, signal)))
        return;
    if (!(await send('step.completed', {
        stepId: 'analyze',
        summary: 'Initial country analysis completed',
    })))
        return;
    if (!(await send('step.started', {
        stepId: 'references',
        label: 'Reviewing available reference information',
    })))
        return;
    if (!(await delay(800, signal)))
        return;
    if (!(await send('step.completed', {
        stepId: 'references',
        summary: 'Reference review completed',
    })))
        return;
    if (!(await send('priorities.proposed', {
        priorities: [
            {
                id: 'priority-1',
                text: 'Assess market size and growth potential',
            },
            {
                id: 'priority-2',
                text: 'Evaluate regulatory and political risks',
            },
            {
                id: 'priority-3',
                text: 'Identify competitive positioning opportunities',
            },
        ],
    })))
        return;
    await send('run.completed', {});
}
//# sourceMappingURL=analysis.service.js.map