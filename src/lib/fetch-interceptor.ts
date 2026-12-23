export function interceptFetch(predicate: (url: string) => boolean, handler: (data: any) => any) {
    const origFetch = unsafeWindow.fetch;

    unsafeWindow.fetch = async function (...args) {
        const response: Response = await origFetch.apply(unsafeWindow, args);

        if (predicate(response.url)) {
            try {
                // await : le site ne reçoit la réponse qu'une fois le clone entièrement lu
                const data = await response.clone().json();
                handler(data);
            } catch (err) {
                // Une erreur ici ne doit pas casser le fetch du site
                console.error('Erreur lors de l\'interception :', err);
            }
        }

        return response;
    };
}
