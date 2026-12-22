import {ChangeDetectionStrategy, Component, OnInit} from '@angular/core';
import {RouterLink} from '@angular/router';
import {hideLoader} from '../app.component';
import {ROUTES} from './test.routes';

@Component({
    selector: 'app-test',
    standalone: true,
    imports: [
        RouterLink,
    ],
    templateUrl: './test.component.html',
    styleUrl: './test.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TestComponent implements OnInit {
    protected readonly testRoutes: readonly string[] = ROUTES.map(route => route.path).filter(Boolean);

    ngOnInit() {
        hideLoader();
    }
}
