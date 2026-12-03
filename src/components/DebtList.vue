<script setup lang="ts">
import { ref } from 'vue'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import { useBarStore } from '../stores/bar'
import { ageDays, ageLabel, formatCents, parseReais } from '../money'
import { chargeLink } from '../phone'
import type { Debt, PaymentMethod } from '../types'
import DebtDetailDialog from './DebtDetailDialog.vue'

const bar = useBarStore()
const detailKey = ref<string | null>(null)
const receivingKey = ref<string | null>(null)
const amountText = ref('')

function reais(cents: number) {
  return (cents / 100).toFixed(2).replace('.', ',')
}

function startReceive(key: string, cents: number) {
  receivingKey.value = receivingKey.value === key ? null : key
  amountText.value = reais(cents)
}

function personAge(debts: Debt[]) {
  return debts.reduce((max, debt) => Math.max(max, ageDays(debt.createdAt)), 0)
}

function canDelete(debt: Debt) {
  return debt.remainingCents === debt.originalCents && !bar.payments.some((payment) => payment.debtId === debt.id)
}

async function receive(method: Exclude<PaymentMethod, 'fiado'>, debts: Debt[]) {
  const cents = parseReais(amountText.value)
  if (cents === null || cents < 1) {
    bar.flash('Digite o valor com até duas casas. Ex.: 20,00')
    return
  }
  const total = debts.reduce((sum, debt) => sum + debt.remainingCents, 0)
  if (cents > total) {
    bar.flash(`Informe um valor até ${formatCents(total)}.`)
    return
  }
  const parts: { debtId: string; amountCents: number }[] = []
  let left = cents
  for (const debt of [...debts].sort((a, b) => a.createdAt - b.createdAt)) {
    if (left < 1) break
    const slice = Math.min(left, debt.remainingCents)
    parts.push({ debtId: debt.id, amountCents: slice })
    left -= slice
  }
  const ok = await bar.payDebts(parts, method)
  if (ok) receivingKey.value = null
}

async function removePerson(name: string, debts: Debt[]) {
  const deletable = debts.filter(canDelete)
  if (!deletable.length) {
    bar.flash('Esse fiado já teve pagamento. Receba o resto.')
    return
  }
  const total = deletable.reduce((sum, debt) => sum + debt.remainingCents, 0)
  const kept = debts.length - deletable.length
  const body = deletable.length === 1
    ? `Apagar ${formatCents(total)} de ${name}?`
    : `Apagar ${deletable.length} contas de ${name}, somando ${formatCents(total)}?`
  const ok = await bar.ask('Apagar fiado', kept ? `${body} A conta que já teve pagamento continua.` : body, 'Apagar')
  if (ok) await bar.removeDebts(deletable.map((debt) => debt.id))
}
</script>

<template>
  <section v-if="bar.debtPeople.length">
    <p class="section-label">A receber</p>
    <Message v-if="!bar.openSession" severity="warn" :closable="false">Abra o caixa antes de receber um fiado.</Message>
    <div class="sheet-table">
      <div class="sheet-head debt-person">
        <span>Pessoa</span>
        <span>Valor</span>
      </div>
      <div v-for="person in bar.debtPeople" :key="person.key" class="sheet-row debt-person" :class="{ 'is-open': receivingKey === person.key }">
        <div class="sheet-who">
          <strong>{{ person.name }}</strong>
        </div>
        <strong class="sheet-money">{{ formatCents(person.cents) }}</strong>
        <div class="debt-meta">
          <p class="movement">{{ person.debts.length === 1 ? '1 conta' : `${person.debts.length} contas` }}</p>
          <p class="movement" :class="{ 'late-mark': personAge(person.debts) >= 30 }">{{ ageLabel(personAge(person.debts)) }}</p>
        </div>
        <div class="debt-actions">
          <a
            v-if="bar.phoneFor(person.name)"
            class="whatsapp-link"
            :href="chargeLink(bar.phoneFor(person.name), person.cents)"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="`Cobrar ${person.name} no WhatsApp`"
          >
            <i class="pi pi-whatsapp" aria-hidden="true" />
          </a>
          <Button
            icon="pi pi-eye"
            rounded
            text
            size="small"
            :severity="detailKey === person.key ? undefined : 'secondary'"
            :aria-label="`Ver fiado de ${person.name}`"
            @click="detailKey = person.key"
          />
          <Button
            icon="pi pi-dollar"
            rounded
            text
            size="small"
            :severity="receivingKey === person.key ? undefined : 'secondary'"
            :disabled="!bar.openSession"
            :aria-label="`Receber fiado de ${person.name}`"
            @click="startReceive(person.key, person.cents)"
          />
          <Button
            icon="pi pi-trash"
            rounded
            text
            size="small"
            severity="danger"
            :aria-label="`Apagar fiado de ${person.name}`"
            @click="removePerson(person.name, person.debts)"
          />
        </div>

        <div v-if="receivingKey === person.key" class="sheet-receive">
          <FloatLabel variant="on" class="field">
            <InputText :id="`person-${person.key}`" v-model="amountText" inputmode="decimal" autocomplete="off" />
            <label :for="`person-${person.key}`">Valor recebido</label>
          </FloatLabel>
          <p v-if="person.debts.length > 1" class="hint">Abate as contas mais antigas primeiro.</p>
          <div class="pay-actions">
            <Button label="Dinheiro" :disabled="bar.busy || !bar.openSession" @click="receive('cash', person.debts)" />
            <Button label="Pix" severity="success" :disabled="bar.busy || !bar.openSession" @click="receive('pix', person.debts)" />
            <Button label="Cartão" severity="info" :disabled="bar.busy || !bar.openSession" @click="receive('card', person.debts)" />
          </div>
        </div>

      </div>
    </div>
    <DebtDetailDialog :person="bar.debtPeople.find((person) => person.key === detailKey) ?? null" @close="detailKey = null" />
  </section>
</template>
