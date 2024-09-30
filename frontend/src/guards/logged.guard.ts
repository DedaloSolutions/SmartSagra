import { inject } from "@angular/core";
import { CanActivateFn, ActivatedRouteSnapshot, RouterStateSnapshot, Router, GuardResult, MaybeAsync } from "@angular/router";
import { UserService } from "src/providers";

export default (...roles: string[]): CanActivateFn => {
    return (route: ActivatedRouteSnapshot, state: RouterStateSnapshot): MaybeAsync<GuardResult> => {
        // Ottengo le istanze dell'UserService e del Router
        const user = inject(UserService);
        const router = inject(Router);
    
        // Se l'utente non è loggato
        if(user.data == undefined) {
            // Reindirizzo l'utente al login
            router.navigateByUrl('/login');
            return false;
        }
        
        // Se nessun ruolo è specificato oppure l'utente è loggato ed è tra i ruoli consentiti
        if(roles.length === 0 || roles.includes(user.data!.user.role))
            return true;

        // Altrimenti lo reindirizzo alla sua home page
        router.navigateByUrl(user.homePage);
        
        
        // Se arriviamo qui significa che l'utente non ha i permessi necessari
        return false;
    };
}


