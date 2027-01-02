import CountUp from 'react-countup';

export default ({value}: {value: number}) => <CountUp end={value} duration={1.3} separator="," preserveValue/>;
