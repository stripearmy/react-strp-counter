import {STRPCounter} from 'react-strp-counter';
import 'react-strp-counter/css';

// Default mode has a fixed duration: ~1.3 s for the leftmost of 9 digits.
export default ({value}: {value: number}) => <STRPCounter value={value} fontSize="20px" delimiter=","/>;
