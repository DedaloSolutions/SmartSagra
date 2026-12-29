import { AfterViewInit, Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'dedalo-color-picker',
    templateUrl: './color-picker.component.html',
    styleUrls: ['./color-picker.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ColorPickerComponent implements AfterViewInit {
  @Output() colorChange: EventEmitter<string> = new EventEmitter();
  colorCallback?: (color: string | undefined) => void;
  _color?: string;
  _hue: string = 'rgba(255, 255, 255, 1)';

  @ViewChild('palette') paletteCanvas?: ElementRef;
  private paletteCtx: CanvasRenderingContext2D | null = null;

  @ViewChild('slider') sliderCanvas?: ElementRef<HTMLCanvasElement>;
  private sliderCtx: CanvasRenderingContext2D | null = null;

  public palettePosition?: { x: number; y: number };
  private sliderPosition?: { x: number; y: number };

  private mousedown?: 'palette' | 'slider';


  ngAfterViewInit() {
    // Aggiorno i canvas
    this.drawPalette();
    this.drawSlider();

    // Se un colore è già presente
    if(this._color != undefined)
      // Aggiorno il colore selezionato e quindi i canvas
      this.color = this._color;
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
    this.paletteCtx.fillStyle = this._hue;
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
        
        // Aggiorno la variabile
        this._color = this.getColorAtPosition('palette');
          
        // Aggiorno il colore selezionato
        this.colorChange.emit(this.color);

        // Se è presente, richiamo il callback
        if(this.colorCallback != undefined)
          this.colorCallback(this.color);

        //
        break;

      case 'slider':
        // Aggiorno la posizione selezionata
        this.sliderPosition = { x: 6, y: event.offsetY }; // x è 6 perché i primi 5 pixel sono occupati dal puntatore

        // Aggiorno lo slider
        this.drawSlider();

        // Aggiorno l'hue
        this._hue = this.getColorAtPosition('slider');

        // Aggiorno la palette
        this.drawPalette();

        // Se una posizione è selezionata
        if(this.palettePosition != undefined) {
          // Aggiorno la variabile
          this._color = this.getColorAtPosition('palette');
          
          // Aggiorno il colore selezionato
          this.colorChange.emit(this.color);

          // Se è presente, richiamo il callback
          if(this.colorCallback != undefined)
            this.colorCallback(this.color);
        }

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


  @Input()
  get color(): string | undefined {
    return this._color;
  }

  set color(value: string) {
    // Imposto il nuovo colore
    this._color = value;


    // Verifico che i canvas siano presenti
    if(this.paletteCanvas == undefined)
      return;

    if(this.sliderCanvas == undefined)
      return;

    // Inizializzo i contesti, se non sono presenti
    if(this.paletteCtx == undefined) 
      this.paletteCtx = this.paletteCanvas.nativeElement.getContext('2d');
    
    if(this.sliderCtx == undefined)
      this.sliderCtx = this.sliderCanvas.nativeElement.getContext('2d');

    // Verifico che i contesti siano presenti
    if(this.paletteCtx === null)
      return;

    if(this.sliderCtx === null)
      return;


    // Estraggo i valori RGBA dal colore ricevuto
    const rgba = value.replace(/^rgba?\(|\s+|\)$/g, '').split(',').map(Number);
    const [r, g, b, a] = rgba;

    // Ottengo le dimensioni dei canvas
    const sliderWidth = this.sliderCanvas.nativeElement.width;
    const sliderHeight = this.sliderCanvas.nativeElement.height;
    const paletteWidth = this.paletteCanvas.nativeElement.width;
    const paletteHeight = this.paletteCanvas.nativeElement.height;

    // Disegno lo slider
    this.drawSlider();

    // Estrapolo l'intero slider
    const sliderPixels = this.sliderCtx.getImageData(0, 0, 1, sliderHeight).data;
    
    // Per tutta l'altezza dello slider
    for(let sliderY=0; sliderY<sliderHeight; sliderY++) {
      // Aggiorno la posizione
      this.sliderPosition = { x: Math.floor(sliderWidth / 2), y: sliderY };

      // Aggiorno l'hue
      const skip = (sliderY * 4);
      this._hue = 'rgba(' + sliderPixels[skip] + ',' + sliderPixels[skip + 1] + ',' + sliderPixels[skip + 2] + ',1)';

      // Disegno la palette
      this.drawPalette();

      // Estrapolo l'intero slider
      const palettePixels = this.paletteCtx.getImageData(0, 0, paletteWidth, paletteHeight).data;


      // Dichiaro il flag per verificare se il colore è stato trovato
      let found: boolean = false;

      // Trova il colore nella palette
      for(let x=0; x<paletteWidth; x++) {
        for(let y=0; y<paletteHeight; y++) {
          // Ottengo l'indice da cui partire
          const skip = (y * paletteWidth + x) * 4;

          // Ottengo il colore nel pixel
          const [ _r, _g, _b ]  = [ palettePixels[skip], palettePixels[skip + 1], palettePixels[skip + 2] ];
          
          // Se il colore corrisponde
          if(_r === r && _g === g && _b === b) {
            // Imposto la posizione
            this.palettePosition = { x, y };

            // Aggiorno la flag ed esco dal ciclo
            found = true;
            break;
          }
        }

        // Se il colore è stato trovato, esco dal ciclo
        if(found)
          break;
      }

      // Se il colore è stato trovato, esco dal ciclo
      if(found)
        break;
    }

    // Disegno palette e slider per disegnare il puntatore
    this.drawSlider();
    this.drawPalette();
  }
}
