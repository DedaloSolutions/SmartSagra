import { AfterViewInit, Component, ElementRef, EventEmitter, HostListener, Input, OnDestroy, OnInit, Output, ViewChild } from '@angular/core';
import { PopoverController } from '@ionic/angular';
import { Subscription } from 'rxjs';

@Component({
  selector: 'dedalo-color-picker',
  templateUrl: './color-picker.component.html',
  styleUrls: ['./color-picker.component.scss'],
})
export class ColorPickerComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input() hue: string = 'rgba(255, 255, 255, 1)';

  colorSubscription?: Subscription;
  colorCallback?: (color: string) => void;
  @Output() color: EventEmitter<string> = new EventEmitter();

  @ViewChild('palette') paletteCanvas?: ElementRef;
  private paletteCtx: CanvasRenderingContext2D | null = null;

  @ViewChild('slider') sliderCanvas?: ElementRef<HTMLCanvasElement>;
  private sliderCtx: CanvasRenderingContext2D | null = null;

  public palettePosition?: { x: number; y: number };
  private sliderPosition?: { x: number; y: number };

  private mousedown?: 'palette' | 'slider';

  
  constructor(private popoverCtrl: PopoverController) { }

  
  ngOnInit() {
    // Se il componente è aperto come popover
    if(this.colorCallback != undefined)
      // Aggiungo la sottoscrizione al colore
      this.colorSubscription = this.color.subscribe(
        (color: string) => {
          this.colorCallback!(color);
        }
      )
  }

  ngAfterViewInit() {
    this.drawPalette();
    this.drawSlider();
  }

  ngOnDestroy() {
    // Se è presente una sottoscrizione per il colore, la rimuovo
    if(this.colorSubscription != undefined)
      this.colorSubscription.unsubscribe();
  }


  drawPalette() {
    // Verifico che il canvas sia presente
    if(this.paletteCanvas == undefined)
      return;

    // Verifico che il contesto bidimensionale sia presente
    if(this.paletteCtx == undefined) 
      this.paletteCtx = this.paletteCanvas.nativeElement.getContext('2d');
    
    if(this.paletteCtx === null)
      return;


    // Estrapolo le dimensioni del canvas
    const width = this.paletteCanvas.nativeElement.width;
    const height = this.paletteCanvas.nativeElement.height;

    // Riempio il rettangolo del colore selezionato
    this.paletteCtx.fillStyle = this.hue;
    this.paletteCtx.fillRect(0, 0, width, height);

    // Inserisco il gradiente bianco
    const whiteGrad = this.paletteCtx.createLinearGradient(0, 0, width, 0);
    whiteGrad.addColorStop(0, 'rgba(255,255,255,1)');
    whiteGrad.addColorStop(1, 'rgba(255,255,255,0)');

    this.paletteCtx.fillStyle = whiteGrad;
    this.paletteCtx.fillRect(0, 0, width, height);

    // Inserisco il gradiente nero
    const blackGrad = this.paletteCtx.createLinearGradient(0, 0, 0, height);
    blackGrad.addColorStop(0, 'rgba(0,0,0,0)');
    blackGrad.addColorStop(1, 'rgba(0,0,0,1)');

    this.paletteCtx.fillStyle = blackGrad;
    this.paletteCtx.fillRect(0, 0, width, height);

    // Se è presente una posizione selezionata
    if(this.palettePosition != undefined) {
      // Inserisco il cursore
      this.paletteCtx.strokeStyle = 'white';
      this.paletteCtx.fillStyle = 'white';
      this.paletteCtx.beginPath();
      this.paletteCtx.arc(this.palettePosition.x, this.palettePosition.y, 10, 0, 2 * Math.PI);
      this.paletteCtx.lineWidth = 5;
      this.paletteCtx.stroke();
    }
  }

  drawSlider() {
    // Verifico che il canvas sia presente
    if(this.sliderCanvas == undefined)
      return;

    // Verifico che il contesto bidimensionale sia presente
    if(this.sliderCtx == undefined) 
      this.sliderCtx = this.sliderCanvas.nativeElement.getContext('2d');
    
    if(this.sliderCtx === null)
      return;


    // Ottengo le dimensioni del canvas
    const width = this.sliderCanvas.nativeElement.width;
    const height = this.sliderCanvas.nativeElement.height;

    // Pulisco il canvas
    this.sliderCtx.clearRect(0, 0, width, height);

    // Creo l'arcobaleno
    const gradient = this.sliderCtx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, 'rgba(255, 0, 0, 1)');
    gradient.addColorStop(0.17, 'rgba(255, 255, 0, 1)');
    gradient.addColorStop(0.34, 'rgba(0, 255, 0, 1)');
    gradient.addColorStop(0.51, 'rgba(0, 255, 255, 1)');
    gradient.addColorStop(0.68, 'rgba(0, 0, 255, 1)');
    gradient.addColorStop(0.85, 'rgba(255, 0, 255, 1)');
    gradient.addColorStop(1, 'rgba(255, 0, 0, 1)');

    this.sliderCtx.beginPath();
    this.sliderCtx.rect(0, 0, width, height);

    this.sliderCtx.fillStyle = gradient;
    this.sliderCtx.fill();
    this.sliderCtx.closePath();

    // Se c'è il cursore selezionato
    if(this.sliderPosition) {
      // Disegno il cursore
      this.sliderCtx.beginPath();
      this.sliderCtx.strokeStyle = 'white';
      this.sliderCtx.lineWidth = 5;
      this.sliderCtx.rect(0, this.sliderPosition.y - 5, width, 10);
      this.sliderCtx.stroke();
      this.sliderCtx.closePath();
    }
  }


  update(canvasType: 'palette' | 'slider', event: MouseEvent) {
    switch(canvasType) {
      case 'palette':
        // Aggiorno la posizione selezionata
        this.palettePosition = { x: event.offsetX, y: event.offsetY };

        // Aggiorno il canvas
        this.drawPalette();
        
        // Aggiorno il colore selezionato
        this.color.emit(this.getColorAtPosition('palette'));

        //
        break;

      case 'slider':
        // Aggiorno la posizione selezionata
        this.sliderPosition = { x: event.offsetX, y: event.offsetY };

        // Aggiorno lo slider
        this.drawSlider();

        // Aggiorno l'hue
        this.hue = this.getColorAtPosition('slider');

        // Aggiorno la palette
        this.drawPalette();

        // Se una posizione è selezionata
        if(this.palettePosition != undefined)
          // Aggiorno il colore selezionato
          this.color.emit(this.getColorAtPosition('palette'));

        //
        break;
    }
  }


  @HostListener('window:mouseup', [])
  onMouseUp() {
    // Imposto il flag
    this.mousedown = undefined;
  }

  onMouseDown(canvasType: 'palette' | 'slider', event: MouseEvent) {
    // Imposto il flag
    this.mousedown = canvasType;

    // Aggiorno i canvas
    this.update(canvasType, event);
  }

  onMouseMove(canvasType: 'palette' | 'slider', event: MouseEvent) {
    // Se non sono in modalità trascinamento
    if(this.mousedown != canvasType)
      return;

    // Aggiorno i canvas
    this.update(canvasType, event);
  }

  
  getColorAtPosition(canvasType: 'palette' | 'slider') {
    switch(canvasType) {
      case 'palette': {
        if(this.paletteCtx == undefined)
          throw new Error('No ctx found');

        if(this.palettePosition == undefined)
          throw new Error('No position found');

        const imageData = this.paletteCtx.getImageData(this.palettePosition.x, this.palettePosition.y, 1, 1).data;
        return 'rgba(' + imageData[0] + ',' + imageData[1] + ',' + imageData[2] + ',1)';
      }

      case 'slider': {
        if(this.sliderCtx == undefined)
          throw new Error('No ctx found');

        if(this.sliderPosition == undefined)
          throw new Error('No position found');

        const imageData = this.sliderCtx.getImageData(this.sliderPosition.x, this.sliderPosition.y, 1, 1).data;
        return 'rgba(' + imageData[0] + ',' + imageData[1] + ',' + imageData[2] + ',1)';
      }
    }
  }
}
