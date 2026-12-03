export type TableStatus = 'libre' | 'ocupada' | 'reservada'

export interface Table {
  id: string
  number: number
  capacity: number
  status: TableStatus
  description: string | null
}