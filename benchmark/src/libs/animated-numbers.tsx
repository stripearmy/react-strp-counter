import AnimatedNumbers from 'react-animated-numbers';

const fontStyle = {fontSize: 20};
const transitions = () => ({duration: 1.3, ease: 'easeOut' as const});
export default ({value}: {value: number}) =>
    <AnimatedNumbers animateToNumber={value} useThousandsSeparator fontStyle={fontStyle} transitions={transitions}/>;
