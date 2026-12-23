/**
 * @param {string} name
 * @param {string} message
 * @param {() => Error} errorProvider
 * @return {unknown|string}
 */
export function getOrPromptString(name: string, message: string, errorProvider: () => Error): string {
    const storedValue = GM_getValue(name);
    if (storedValue) {
        return "" + storedValue;
    }

    const value = prompt(message);
    if (!value) {
        throw errorProvider();
    }

    GM_setValue(name, value)
    return value;
}

export function onUrlChange(callback: (url: URL) => void): void {
    let lastUrl = location.href;
    const nav = (window as any).navigation; // types parfois absents de TypeScript

    nav.addEventListener('currententrychange', () => {
        if (location.href === lastUrl) return;
        lastUrl = location.href;
        callback(new URL(lastUrl));
    });
}
