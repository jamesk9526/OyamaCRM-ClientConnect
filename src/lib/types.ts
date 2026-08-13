export type StaffRole = 'ADMIN' | 'DIRECTOR' | 'NURSE' | 'ADVOCATE' | 'VIEWER'
export interface User { id: string; email: string; firstName: string; lastName: string; role: StaffRole }
export interface ClientSummary {
  id: string; clientNumber: number; firstName: string; lastName: string; preferredName?: string | null
  phone?: string | null; email?: string | null; status: string; intakeDate: string
  preferredContactMethod: string; okayToText: boolean; _count?: { visits: number; appointments: number }
}
export interface Appointment {
  id: string; startsAt: string; endsAt: string; type: string; status: string; location?: string | null
  client: Pick<ClientSummary, 'id' | 'clientNumber' | 'firstName' | 'lastName'>
  staff?: { firstName: string; lastName: string } | null
}
export interface ClientDetail extends ClientSummary {
  middleName?: string | null; dateOfBirth?: string | null; addressLine1?: string | null; addressLine2?: string | null
  city?: string | null; state?: string | null; postalCode?: string | null; okayToLeaveVoicemail: boolean
  contactInstructions?: string | null; referralSource?: string | null; language?: string | null; maritalStatus?: string | null
  employmentStatus?: string | null; housingStatus?: string | null
  pregnancies: Array<{ id: string; estimatedDueDate?: string | null; outcome?: string | null; pregnancyTestResult?: string | null; notes?: string | null }>
  appointments: Appointment[]
  visits: Array<{ id: string; occurredAt: string; visitType: string; summary?: string | null; staff: { firstName: string; lastName: string }; services: Array<{ id: string; quantity: number; serviceType: { name: string } }> }>
  notes: Array<{ id: string; body: string; createdAt: string; private: boolean; author: { firstName: string; lastName: string } }>
}
