import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';

@Component({
    selector: 'app-loading',
    templateUrl: './loading.page.html',
    styleUrls: ['./loading.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class LoadingPage implements OnInit {
  loaded: boolean = false;

  constructor(private router: Router) { }

  ngOnInit() {
    setTimeout(
      () => {
        // Avvio l'animazione
        this.loaded = true;

        // Navigo al login quando l'animazione è terminata
        setTimeout(
          () => {
            // Navigo alla pagina di login
            this.router.navigate(['login']);
          },
        2200)
      },
    500);
  }

}
