import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Reservation, CreateReservationDto } from '../models/reservation.model';
import { environment } from '../../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ReservationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/restaurants`;

  create(restaurantId: string, dto: CreateReservationDto): Observable<Reservation> {
    return this.http.post<Reservation>(
      `${this.baseUrl}/${restaurantId}/reservations`,
      dto
    );
  }
}
