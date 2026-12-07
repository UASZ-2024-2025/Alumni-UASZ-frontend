import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService as AuthApi } from '../../../api/generes/utilisateurs/api/auth.service';
import { MessageResponse } from '../../../api/generes/utilisateurs/model/messageResponse';
import { RegisterRequest } from '../../../api/generes/utilisateurs/model/registerRequest';

@Injectable({ providedIn: 'root' })
export class CompteService {
  private readonly api = inject(AuthApi);

  /** 202 dans tous les cas : si l'adresse a déjà un compte, son titulaire est prévenu par email (ALUM-271). */
  inscrire(donnees: RegisterRequest): Observable<MessageResponse> {
    return this.api.registerUser(donnees);
  }
  confirmerEmail(token: string): Observable<MessageResponse> {
    return this.api.confirmEmail({ token });
  }
  renvoyerConfirmation(email: string): Observable<MessageResponse> {
    return this.api.resendConfirmation({ email });
  }
  motDePasseOublie(email: string): Observable<MessageResponse> {
    return this.api.forgotPassword({ email });
  }
  reinitialiserMotDePasse(token: string, newPassword: string): Observable<MessageResponse> {
    return this.api.resetPassword({ token, newPassword });
  }
}