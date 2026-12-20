import SlotCounter from 'react-slot-counter';

export default ({value}: {value: number}) => <SlotCounter value={value.toLocaleString('en-US')} duration={1.3}/>;
