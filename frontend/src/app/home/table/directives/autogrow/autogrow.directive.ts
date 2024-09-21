import { Directive, ElementRef, HostListener, Input, OnInit } from '@angular/core';

@Directive({
  selector: '[autogrow]'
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
    this.adjustHeight();
  }

  // Regola l'altezza dell'area di testo in modo che corrisponda al suo scrollHeight
  private adjustHeight(): void {
    // Controllo se la direttiva è attiva
    if(!this.isActive)
      return;

    // Ottengo l'elemento collegato alla directive
    const textArea = this.element.nativeElement as HTMLTextAreaElement;
    
    // Reimposto l'altezza in modo che torni alla dimensione originale
    textArea.style.height = 'auto';
    
    // Imposta l'altezza per eliminare lo scroll
    textArea.style.height = textArea.scrollHeight + 'px';
  }
}