package com.serhat.secondhand.cloudinary;

import com.cloudinary.Cloudinary;
import com.serhat.secondhand.cloudinary.application.CloudinaryService;
import com.serhat.secondhand.cloudinary.util.CloudinaryErrorCodes;
import com.serhat.secondhand.core.exception.BusinessException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

/** A file the user must replace is the user's error (4xx with its own code), not a server failure. */
class CloudinaryServiceTest {

    private final Cloudinary cloudinary = mock(Cloudinary.class);
    private final CloudinaryService service = new CloudinaryService(cloudinary);

    @Test
    void rejectedFilesKeepTheirOwnErrorCode() {
        assertRejected(new MockMultipartFile("image", "a.png", "image/png", new byte[0]), CloudinaryErrorCodes.IMAGE_EMPTY);
        assertRejected(new MockMultipartFile("image", "a.pdf", "application/pdf", new byte[]{1}), CloudinaryErrorCodes.IMAGE_TYPE_NOT_ALLOWED);
        assertRejected(new MockMultipartFile("image", "a.png", "image/png", new byte[10 * 1024 * 1024 + 1]), CloudinaryErrorCodes.IMAGE_TOO_LARGE);
        verifyNoInteractions(cloudinary);
    }

    private void assertRejected(MockMultipartFile file, CloudinaryErrorCodes expected) {
        assertThatThrownBy(() -> service.uploadImage(file)).isInstanceOfSatisfying(BusinessException.class, e -> {
            assertThat(e.getErrorCode()).isEqualTo(expected.getCode());
            assertThat(e.getHttpStatus().is4xxClientError()).isTrue();
        });
    }
}
