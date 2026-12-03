import type { Request, Response, NextFunction } from 'express'
import type { ReservationService } from '@services/reservation.service.js'
import type { Reservation } from '@models/reservation.model.js'
import type { Table } from '@models/table.model.js'

export class ReservationController {
    constructor(private readonly reservationService: ReservationService) {}

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reservation = await this.reservationService.create({
                restaurantId: req.params.restaurantId as string,
                tableId: req.body.tableId,
                guests: req.body.guests
            })
            res.status(201).json(this.toJSON(reservation))
        } catch (error) {
            next(error)
        }
    }

    getAll = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const reservations = await this.reservationService.list(req.params.restaurantId as string)
            res.status(200).json(reservations.map(r => this.toJSON(r)))
        } catch (error) {
            next(error)
        }
    }

    validateCode = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const table = await this.reservationService.validateCode(req.params.restaurantId as string, req.body.code)
            res.status(200).json(this.toPublicTableJSON(table))
        } catch (error) {
            next(error)
        }
    }

    private toJSON(reservation: Reservation) {
        return {
            id: reservation.id,
            restaurantId: reservation.restaurantId,
            tableId: reservation.tableId,
            code: reservation.code,
            guests: reservation.guests,
            status: reservation.status,
            createdAt: reservation.createdAt,
            updatedAt: reservation.updatedAt
        }
    }

    private toPublicTableJSON(table: Table) {
        return {
            id: table.id,
            number: table.number,
            capacity: table.capacity,
            status: table.status,
            description: table.description
        }
    }
}
