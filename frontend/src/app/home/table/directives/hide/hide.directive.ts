import { Directive, ElementRef, Input } from '@angular/core';

@Directive({
  selector: '[hide]'
})
export class HideDirective {
  private _isActive: boolean = false;

  constructor(private element: ElementRef) { }


  @Input('hide')
  get isActive(): boolean {
    return this._isActive;
  }

  set isActive(value: boolean) {
    // Aggiorno il valore
    this._isActive = value;


    // Ottengo l'elemento collegato alla directive
    const textArea = this.element.nativeElement as HTMLTextAreaElement;
    
    // Se non c'è alcun testo ed è attivo
    if(textArea.value.trim().length === 0 && this._isActive)
      // Nascondo l'elemento
      textArea.style.display = 'none';
    else
      // Mostro l'elemento 
      textArea.style.display = 'unset';
  }

}
