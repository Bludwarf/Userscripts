export function pad2(i: number): Pad2Number {
    if (!i) {
        return '00';
    }
    return (i < 10 ? '0' : '') + i as Pad2Number;
}

export type Pad2Number = `${number}${number}`;
