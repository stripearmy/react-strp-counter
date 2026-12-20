import {STRPCounter} from 'react-strp-counter';
import 'react-strp-counter/css';

// 10 * 0.07 s roll + 8 * 0.07 s ripple = ~1.3 s
export default ({value}: {value: number}) =>
    <STRPCounter value={value} fontSize="20px" delimiter="," rollingMode stepDuration={0.07}/>;
