import { Component, ElementRef, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { Category, Plate, PlateAmount } from 'src/models';
import { DataService, LanguageService, UserService } from 'src/providers';

@Component({
    selector: 'app-main',
    templateUrl: './main.page.html',
    styleUrls: ['./main.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class MainPage {
  @ViewChild('scroll', { static: true }) scroll!: ElementRef<HTMLElement>;

  q: string = '';

  // Categoria visibile durante lo scorrimento
  private sectionId?: number;

  constructor(public language: LanguageService,
              public user: UserService,
              public data: DataService) { }

  
  /**
   * Quantità di un piatto nel carrello
   */
  getAmount(plateId: number): number {
    return this.data.currentOrder.plates.find(({ id }) => id === plateId)?.amount ?? 0;
  }

  /**
   * Numero di piatti nel carrello
   */
  get count(): number {
    return this.data.currentOrder.plates.reduce((acc, { amount }) => acc + amount, 0);
  }

  /**
   * Categoria da evidenziare: quella visibile, oppure la prima
   */
  get activeId(): number | undefined {
    const { menu } = this;

    return (menu.find(({ category }) => category.id === this.sectionId) ?? menu[0])?.category.id;
  }

  private get sections(): HTMLElement[] {
    return Array.from(this.scroll.nativeElement.querySelectorAll<HTMLElement>('section[data-category]'));
  }

  /**
   * Altezza della barra con ricerca e categorie, che copre l'inizio dei piatti
   */
  private get toolsHeight(): number {
    return this.scroll.nativeElement.querySelector('.tools')?.clientHeight ?? 0;
  }

  goTo(categoryId: number) {
    const section = this.sections.find(({ dataset }) => dataset['category'] === categoryId.toString());

    if(section != undefined)
      this.scroll.nativeElement.scrollTo({ top: section.offsetTop - this.toolsHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  updateSection() {
    const { scrollTop, clientHeight, scrollHeight } = this.scroll.nativeElement;
    const { sections } = this;

    // In fondo alla pagina l'ultima categoria potrebbe non raggiungere mai l'inizio
    const current = (scrollTop + clientHeight >= scrollHeight - 2) ? sections.pop() : sections.filter(({ offsetTop }) => offsetTop - this.toolsHeight <= scrollTop + 8).pop();

    this.sectionId = (current == undefined) ? undefined : Number.parseInt(current.dataset['category']!);
  }

  /**
   * Piatti da mostrare, divisi per categoria e filtrati dalla ricerca
   */
  get menu(): Array<{ category: Category, plates: Plate[] }> {
    const q = this.normalize(this.q);

    return this.data.categories
      .map((category) => ({
        category,
        plates: this.data.plates.filter(({ categoryId, name, description }) =>
          categoryId === category.id && [ category.name, name, description ].some((str) => this.normalize(str).includes(q))
        )
      }))
      .filter(({ plates }) => plates.length > 0);
  }

  /**
   * Rende un testo confrontabile, ignorando maiuscole e accenti
   */
  private normalize(str: string): string {
    return str.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  getAllergens({ allergens }: Plate): string {
    return allergens.map((allergen) => this.language.get(allergen)).join(', ');
  }

  private getPlate(plateId: number): PlateAmount {
    // Cerco il piatto nell'ordine
    let plate = this.data.currentOrder.plates.find(({ id }) => id === plateId);

    // Se non è presente
    if(plate == undefined) {
      // Lo inizializzo
      plate = {
        id: plateId,
        amount: 0,
        info: []
      }

      // Lo inserisco nell'ordine
      this.data.currentOrder.plates.push(plate);
    }

    // Lo restituisco
    return plate;
  }

  decrement(plateId: number) {
    // Ottengo il piatto
    const plate = this.getPlate(plateId);

    // Lo decremento
    plate.amount = Math.max(0, plate.amount - 1);
    plate.info.pop();

    // Se l'ammontare è zero
    if(plate.amount === 0) {
      // Rimuovo il piatto dall'ordine
      const index = this.data.currentOrder.plates.findIndex(({ id }) => plateId === id);
      this.data.currentOrder.plates.splice(index, 1);
    }
  }

  increment(plateId: number) {
    // Ottengo il piatto
    const plate = this.getPlate(plateId);

    // Lo incremento
    if(plate.amount >= 99)
      return;

    plate.amount++;
    plate.info.push({ status: 'new', notes: '' });
  }

}
