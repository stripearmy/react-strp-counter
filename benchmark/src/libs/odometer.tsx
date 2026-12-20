import Odometer from 'react-odometerjs';
import 'odometer/themes/odometer-theme-minimal.css';
import './odometer.css';

export default ({value}: {value: number}) => <Odometer value={value} format="(,ddd)" duration={1300}/>;
