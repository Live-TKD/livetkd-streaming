import { IonButton, IonContent, IonHeader, IonPage, IonTitle, IonToolbar } from '@ionic/react';
import ExploreContainer from '../components/ExploreContainer';
import './Home.css';

const Home: React.FC = () => {
  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Streaming APP</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <IonButton expand="block" routerLink="/viewer" className="ion-margin-top">
          Go to Viewer
        </IonButton>
        <IonButton expand="block" routerLink="/publisher" className="ion-margin-top">
          Go to Publisher
        </IonButton>
      </IonContent>
    </IonPage>
  );
};

export default Home;
