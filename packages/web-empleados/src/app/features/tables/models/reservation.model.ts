export type ReservationStatus = 'pendiente' | 'utilizada'

export interface Reservation {
  id: string
  restaurantId: string
  tableId: string
  code: string
  guests: number
  status: ReservationStatus
  createdAt: string
  updatedAt: string
}

export interface CreateReservationDto {
  tableId: string
  guests: number
}
