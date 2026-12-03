import { Router } from 'express'
import { TableController } from '@controllers/table.controller.js'
import { dbConfig } from '@config/database.js'
import { SqliteTableRepository } from '@repositories/table.repository.js'
import { TableService } from '@services/table.service.js'
import { authenticate, authorize } from '@shared/infrastructure/http/middlewares.js'

const tableRepository = new SqliteTableRepository(dbConfig)
const tableService = new TableService(tableRepository)
const tableController = new TableController(tableService)

const router = Router({ mergeParams: true })

router.get('/', authenticate, authorize(['admin', 'manager', 'camarero']), tableController.getAll)
router.post('/', authenticate, authorize(['admin']), tableController.create)
router.get('/:tableId', authenticate, authorize(['admin']), tableController.getById)
router.put('/:tableId', authenticate, authorize(['admin']), tableController.update)
router.delete('/:tableId', authenticate, authorize(['admin']), tableController.delete)
router.patch('/:tableId/status', authenticate, authorize(['admin', 'manager', 'camarero']), tableController.changeStatus)

export default router
