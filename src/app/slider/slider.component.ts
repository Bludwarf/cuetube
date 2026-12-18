import {Component, Input, input, output} from '@angular/core';

@Component({
    selector: 'app-slider',
    templateUrl: './slider.component.html',
    styleUrls: ['./slider.component.css'],
    standalone: false
})
export class SliderComponent {

    readonly trackIsLoading = input<boolean>(false);
    @Input() value: number;
    readonly valueChange = output<number>();
    @Input() min: number;
    @Input() max: number;
}
