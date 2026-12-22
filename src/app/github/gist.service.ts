import {inject, Injectable} from '@angular/core';
import {Octokit} from '@octokit/core';
import {TokenRepository} from '../token-repository';
import type {RequestHeaders} from '@octokit/types/dist-types/RequestHeaders';
import {HttpClient} from '@angular/common/http';

const API_VERSION = '2026-03-10';

// https://gist.github.com/Bludwarf/0f9b813f1dca9ffba7a1c5d1139a30c7
const DISCS_GIST_ID = '0f9b813f1dca9ffba7a1c5d1139a30c7';
const DISCS_FILE_NAME = 'discs.json';

// Octokit.js
// https://github.com/octokit/core.js#readme
const octokit = new Octokit();

@Injectable({providedIn: 'root'})
export class GistService {

    private readonly tokenRepository = inject(TokenRepository);
    private readonly httpClient = inject(HttpClient);

    async getDiscsJson(): Promise<string> {
        const response = await octokit.request('GET /gists/{gist_id}', {
            gist_id: DISCS_GIST_ID,
            headers: this.getHeaders(false),
        });
        if (response.status >= 400) {
            throw new Error(`Erreur lors de la récupération des disques depuis le gist ${DISCS_GIST_ID}`);
        }
        return response.data.files[DISCS_FILE_NAME].content;
    }

    async updateDiscsJson(discsJson: string): Promise<void> {
        const response = await octokit.request('PATCH /gists/{gist_id}', {
            gist_id: DISCS_GIST_ID,
            description: 'Sauvegarde des disques CueTube',
            files: {
                'discs.json': {
                    content: discsJson,
                }
            },
            headers: this.getHeaders(true),
        });
        if (response.status >= 400) {
            throw new Error(`Erreur lors de la mise à jour des disques sur le gist ${DISCS_GIST_ID}`);
        }
    }

    private getHeaders(authenticated: boolean): RequestHeaders {
        const headers: RequestHeaders = {
            'X-GitHub-Api-Version': API_VERSION,
        };
        if (authenticated) {
            headers.Authorization = `Bearer ${(this.getToken())}`;
        }
        return headers;
    }

    private getToken() {
        return this.tokenRepository.getGitHubToken();
    }
}
