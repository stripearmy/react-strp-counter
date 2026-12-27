import NumberFlow from '@number-flow/react';

const timing = {duration: 1300, easing: 'ease-out'};
export default ({value}: {value: number}) =>
    <NumberFlow value={value} locales="en-US" transformTiming={timing} spinTiming={timing}/>;
