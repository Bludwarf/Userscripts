/**
 * @example export class Model extends DtoWrapper<Dto>() {}
 * @example export class Model extends DtoWrapper<Dto, 'overriddenField'>() {}
 * @constructor
 */
export function DtoWrapper<T extends object, Overridden extends keyof T = never>() {
    class Base {
        constructor(readonly dto: T) {
            for (const key of Object.keys(dto) as (keyof T)[]) {
                // Ne pas masquer un membre défini par la sous-classe
                if (key in this) continue;
                Object.defineProperty(this, key, {get: () => dto[key], enumerable: true});
            }
        }
    }

    // TypeScript ne voit pas defineProperty : on déclare le type obtenu
    return Base as new (dto: T) => Base & Readonly<Omit<T, Overridden>>;
}
