import {Injectable} from '@angular/core';

@Injectable({providedIn: 'root'})
export class TokenRepository {

    private readonly tokensByName = new Map<string, string>();

    // Token généré via l'URL https://github.com/settings/personal-access-tokens/new
    // Token name : cuetube
    // Expiration : 22/12/2027 (max 1 an sinon erreur silencieuse)
    // Repository access : Public repositories
    // Permissions : Gists : Read and write
    getGitHubToken() {
        return this.get('Token GitHub', 'GITHUB_TOKEN', true);
    }

    private get(message: string, name: string, required: boolean) {
        if (!this.tokensByName.has(name)) {
            const localStorageKey = name;
            if (!(localStorageKey in localStorage)) {
                localStorage.setItem(localStorageKey, prompt(message));
            }
            const token = localStorage.getItem(localStorageKey);
            if (!token && required) {
                localStorage.removeItem(localStorageKey); // Pour éviter de garder une valeur invalide
                throw new Error(`${message} requis`);
            }
            this.tokensByName.set(name, token);
        }
        return this.tokensByName.get(name);
    }
}
