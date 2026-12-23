export function groupBy<K, T>(array: T[], field: keyof T): Map<K, T[]> {
    const groups = new Map<K, T[]>();
    for (const item of array) {
        const key = item[field] as K; // TODO dynamique
        if (!groups.has(key)) {
            groups.set(key, []);
        }
        groups.get(key).push(item);
    }
    return groups;
}
