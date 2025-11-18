export class InputHistory {
    private history: string[] = [];

    add(msg: string) {
        this.history.push(msg);
    }
    get(index: number) {
        return this.history[index < 0 ? this.history.length + index : index];
    }

    getFromHistory<T>(dir: number, currentIndex: number | undefined, history: T[]) { //direction currentIndex
        currentIndex = currentIndex || -1;
        if (currentIndex == null) {
            if (dir === 1)
                return undefined;
            currentIndex = -1;
        }
        const activateHistory = true; // TODO: if -1 and top line or 1 and botton line

        if (activateHistory) {
            const m = this.get(currentIndex);
            if (m != null) {
            }
            console.log("got", m);
        }

        return history[currentIndex < 0 ? history.length + currentIndex : currentIndex];
        //return currentIndex;
    }
}