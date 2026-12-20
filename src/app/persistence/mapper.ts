export abstract class Mapper<T, D> {

    fromDtoArray(dtoArray: D[], ignoreErrors = false): T[] {
        return dtoArray.map((dto: D) => {
            try {
                return this.fromDto(dto);
            } catch (e) {
                if (ignoreErrors) {
                    console.warn(`Erreur ignorée lors de la conversion depuis le DTO`, dto, e);
                    return undefined;
                } else {
                    throw e;
                }
            }
        }).filter(dto => dto !== undefined);
    }

    abstract fromDto(dto: D): T;

    toDtoArray(itemArray: T[]): D[] {
        return itemArray.map((item: T) => this.toDto(item));
    }

    abstract toDto(item: T): D;
}
