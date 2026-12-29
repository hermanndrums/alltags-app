/** Die elf Terminfarben von Google Kalender; andere nimmt Google nicht an. */
export const EVENT_COLORS = [
  { id: '11', name: 'Tomate', hex: '#D50000' },
  { id: '4', name: 'Flamingo', hex: '#E67C73' },
  { id: '6', name: 'Mandarine', hex: '#F4511E' },
  { id: '5', name: 'Banane', hex: '#F6BF26' },
  { id: '2', name: 'Salbei', hex: '#33B679' },
  { id: '10', name: 'Basilikum', hex: '#0B8043' },
  { id: '7', name: 'Pfau', hex: '#039BE5' },
  { id: '9', name: 'Heidelbeere', hex: '#3F51B5' },
  { id: '1', name: 'Lavendel', hex: '#7986CB' },
  { id: '3', name: 'Weintraube', hex: '#8E24AA' },
  { id: '8', name: 'Graphit', hex: '#616161' },
];

export const colorHex = (id?: string) => EVENT_COLORS.find((c) => c.id === id)?.hex;
