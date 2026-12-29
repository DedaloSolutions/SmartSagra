import { inject } from "@angular/core";
import { ActivatedRouteSnapshot, RouterStateSnapshot, MaybeAsync, GuardResult, Router } from "@angular/router";
import { UserService } from "src/providers";

export default (route: ActivatedRouteSnapshot, state: RouterStateSnapshot): MaybeAsync<GuardResult> => {
    // Ottengo le istanze dell'UserService e del Router
    const user = inject(UserService);
    const router = inject(Router);

    // Se l'utente non è loggato
    if(user.data == undefined)
       return true;

    // Il link di recupero deve funzionare anche se in questo browser è già presente una sessione
    if(state.url.startsWith('/reset-password'))
       return true;
    
    // Lo reindirizzo alla home page
    router.navigateByUrl(user.homePage);
    return false;
}