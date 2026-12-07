import { ref } from 'vue';

const keysCount = ref(0);
const openTicketsCount = ref(0);

export function useCabinetState() {
    function setCabinetCounts(keys: number, openTickets: number) {
        keysCount.value = keys;
        openTicketsCount.value = openTickets;
    }

    return {
        keysCount,
        openTicketsCount,
        setCabinetCounts,
    };
}
