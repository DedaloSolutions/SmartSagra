import { Directive, ElementRef, HostListener, Input, OnInit } from '@angular/core';

@Directive({
    selector: '[autogrow]',
    standalone: false
})
export class AutogrowDirective implements OnInit {
  @Input('autogrow') isActive: boolean = false;
  
  constructor(private element: ElementRef) { }

  // Imposta l'altezza iniziale del componente
  ngOnInit() {
    this.adjustHeight();  
  }


  // Al modificare dell'input aggiusto l'altezza
  @HostListener('input', [])
  onInput(): void {
    // Controllo se la direttiva è attiva
    if(!this.isActive)
      return;

    this.adjustHeight();
  }

  // Regola l'altezza dell'area di testo in modo che corrisponda al suo scrollHeight
  private adjustHeight(): void {
    // Ottengo l'elemento collegato alla directive
    const textArea = this.element.nativeElement as HTMLTextAreaElement;
    
    // Reimposto l'altezza in modo che torni alla dimensione originale
    textArea.style.height = 'auto';
    
    // Ottengo l'altezza attuale
    const currentHeight = textArea.scrollHeight;

    // Creo l'intervallo
    const interval = setInterval(
      () => {
        // Se l'altezza non è cambiata, esco dalla funzione
        if(currentHeight === textArea.scrollHeight)
          return;

        // Annullo l'intervallo
        clearInterval(interval);

        // Imposta l'altezza per eliminare lo scroll
        textArea.style.height = (textArea.scrollHeight + 2) + 'px';
      }
    )
  }
}