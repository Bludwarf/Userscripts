const fetchListeners: FetchListener<unknown>[] = [];

function interceptFetch() {
    const origFetch = unsafeWindow.fetch;

    unsafeWindow.fetch = async function (...args) {
        const response: Response = await origFetch.apply(unsafeWindow, args);

        const matchingFetchListeners = fetchListeners.filter(fetchListener => fetchListener.predicate(response.url));
        if (matchingFetchListeners.length > 0) {
            try {
                // await : le site ne reçoit la réponse qu'une fois le clone entièrement lu
                const data = await response.clone().json();
                for (const fetchListener of matchingFetchListeners) {
                    fetchListener.handler(data, response.url);
                }
            } catch (err) {
                // Une erreur ici ne doit pas casser le fetch du site
                console.error('Erreur lors de l\'interception :', err);
            }
        }

        return response;
    };
}

export function addFetchListener<T>(fetchListener: FetchListener<T>) {
    if (fetchListeners.length === 0) {
        interceptFetch();
    }
    fetchListeners.push(fetchListener);
}

interface FetchListener<T> {
    predicate: (url: string) => boolean;
    handler: (data: T, url: string) => any;
}

export class Api {
    constructor(
        readonly host: string,
    ) {
    }
}

export class Endpoint<P extends Record<string, any>, D, T> {
    private readonly cache = new Map<string, T>();

    constructor(
        readonly api: Api,
        readonly pathnameTemplate: string,
        readonly map: (params: P, data: D) => T,
    ) {
    }

    get(params: P): Promise<T> {
        let pathname = this.pathnameTemplate;
        for (const key in params) {
            pathname = pathname.replace(`{${key}}`, params[key]);
        }

        if (this.cache.has(pathname)) {
            return Promise.resolve(this.cache.get(pathname));
        }

        return new Promise((resolve, reject) => {
            const fetchListener: FetchListener<D> = {
                predicate: urlString => {
                    const url = new URL(urlString)
                    if (url.host !== this.api.host) {
                        return false;
                    }
                    return url.pathname === pathname;
                },
                handler: (data: D, url: string) => {
                    const wrappedData = this.map(params, data);
                    this.cache.set(url, wrappedData);
                    this.cache.set(pathname, wrappedData);
                    resolve(wrappedData);
                },
            };
            addFetchListener(fetchListener);
        });
    }
}
