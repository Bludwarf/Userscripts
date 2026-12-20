export function hideByQuerySelector(selectors: string) {
    const element = document.querySelector<HTMLElement>(selectors);
    element.style.display = "none";
}

export function showByQuerySelector(selectors: string) {
    const element = document.querySelector<HTMLElement>(selectors);
    element.style.display = "";
}
